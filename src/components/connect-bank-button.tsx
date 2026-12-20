"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Landmark, Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { createConnectToken, syncBankConnection } from "@/services/open-finance";

// O widget acessa window, então só carrega no navegador.
const PluggyConnect = dynamic(
  () => import("react-pluggy-connect").then((m) => m.PluggyConnect),
  { ssr: false }
);

interface ConnectBankButtonProps extends Omit<ButtonProps, "onClick"> {
  /** Item existente para reconectar (ex.: senha do banco mudou). */
  updateItemId?: string;
  label?: string;
}

export function ConnectBankButton({ updateItemId, label, children, ...buttonProps }: ConnectBankButtonProps) {
  const [connectToken, setConnectToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const open = async () => {
    setLoading(true);
    try {
      setConnectToken(await createConnectToken(updateItemId));
    } catch (e: any) {
      toast({ variant: "destructive", title: "Não foi possível abrir a conexão", description: e.message });
      setLoading(false);
    }
  };

  const close = () => {
    setConnectToken(null);
    setLoading(false);
  };

  const handleSuccess = async ({ item }: { item: { id: string } }) => {
    close();
    toast({ title: "Banco conectado!", description: "Importando saldo e transações..." });
    try {
      const r = await syncBankConnection(item.id);
      toast({
        title: "Sincronização concluída",
        description: `${r.accounts} conta(s) e ${r.transactions} nova(s) transação(ões) importadas.`,
      });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro ao importar dados", description: e.message });
    }
  };

  return (
    <>
      <Button {...buttonProps} onClick={open} disabled={loading || buttonProps.disabled}>
        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Landmark className="w-4 h-4 mr-2" />}
        {children ?? label ?? "Conectar banco"}
      </Button>
      {connectToken && (
        <PluggyConnect
          connectToken={connectToken}
          updateItem={updateItemId}
          includeSandbox={process.env.NEXT_PUBLIC_PLUGGY_INCLUDE_SANDBOX === "true"}
          language="pt"
          onSuccess={handleSuccess}
          onError={(error) => {
            toast({ variant: "destructive", title: "Falha ao conectar", description: error.message });
          }}
          onClose={close}
        />
      )}
    </>
  );
}
