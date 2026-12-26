import { callRpc, deleteRow, insertRow, listRows, updateRow, watch } from '@/lib/db';
import { getSupabase } from '@/lib/supabase';

const BUCKET = 'dream-images';
const SIGNED_URL_SECONDS = 60 * 60 * 24;

export interface Dream {
    id: string;
    title: string;
    targetAmount: number;
    currentAmount: number;
    dueDate: Date;
    /** Link temporário: o bucket das imagens é privado. */
    imageURL: string;
    imagePath: string;
    createdAt: Date;
}

export interface DreamInput {
    title: string;
    targetAmount: number;
    dueDate: Date;
}

const loadDreams = async (): Promise<Dream[]> => {
    const dreams = await listRows<Omit<Dream, 'imageURL'>>('dreams', { orderBy: 'due_date', ascending: true });
    if (dreams.length === 0) return [];
    const { data, error } = await getSupabase()
        .storage.from(BUCKET)
        .createSignedUrls(dreams.map((dream) => dream.imagePath), SIGNED_URL_SECONDS);
    if (error) throw error;
    return dreams.map((dream, index) => ({ ...dream, imageURL: data[index]?.signedUrl ?? '' }));
};

export const getDreams = (userId: string, callback: (dreams: Dream[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('dreams', loadDreams, callback);
};

const uploadImage = async (userId: string, image: File): Promise<string> => {
    // Nome gerado: o nome original pode ter acentos, que o Storage recusa.
    const path = `${userId}/${crypto.randomUUID()}`;
    const { error } = await getSupabase().storage.from(BUCKET).upload(path, image, { contentType: image.type });
    if (error) throw new Error("Não foi possível enviar a imagem.");
    return path;
};

const removeImage = async (path: string) => {
    const { error } = await getSupabase().storage.from(BUCKET).remove([path]);
    if (error) console.warn("Não foi possível apagar a imagem do sonho:", error);
};

export const addDream = async (userId: string, dream: DreamInput, image: File) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    const imagePath = await uploadImage(userId, image);
    try {
        await insertRow('dreams', { ...dream, imagePath });
    } catch (error) {
        await removeImage(imagePath);
        throw error;
    }
};

export const updateDream = async (userId: string, current: Dream, dream: DreamInput, image?: File) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    if (!image) {
        await updateRow('dreams', current.id, dream);
        return;
    }
    const imagePath = await uploadImage(userId, image);
    try {
        await updateRow('dreams', current.id, { ...dream, imagePath });
    } catch (error) {
        await removeImage(imagePath);
        throw error;
    }
    await removeImage(current.imagePath);
};

export const deleteDream = async (userId: string, dream: Dream) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await deleteRow('dreams', dream.id);
    await removeImage(dream.imagePath);
};

export const contributeToDream = async (dreamId: string, amount: number) => {
    await callRpc('contribute_to_dream', { p_dream_id: dreamId, p_amount: amount }, ['dreams', 'transactions']);
};

/** Apaga todas as imagens do usuário. Usado ao zerar os dados ou excluir a conta. */
export const deleteAllDreamImages = async (userId: string) => {
    const bucket = getSupabase().storage.from(BUCKET);
    for (;;) {
        const { data, error } = await bucket.list(userId, { limit: 100 });
        if (error) throw error;
        if (data.length === 0) return;
        const { data: removed, error: removeError } = await bucket.remove(data.map((file) => `${userId}/${file.name}`));
        if (removeError) throw removeError;
        if (removed.length === 0) throw new Error("Não foi possível apagar as imagens dos sonhos.");
    }
};
