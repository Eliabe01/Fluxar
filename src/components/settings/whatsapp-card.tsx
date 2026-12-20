"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, MessageCircle, Copy, ExternalLink } from "lucide-react";
import {
  createWhatsAppLinkCode,
  getWhatsAppStatus,
  setWhatsAppAlerts,
  unlinkWhatsApp,
  type WhatsAppStatus,
} from "@/actions/whatsapp";

const formatPhone = (phone: string) => {
  const m = phone.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+55 (${m[1]}) ${m[2]}-${m[3]}` : `+${phone}`;
};

export function WhatsAppCard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const [code, setCode] = useState<{ code: string; expiresAt: number; link: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    const token = await user.getIdToken();
    const next = await getWhatsAppStatus(token);
    setStatus(next);
    if (next.linked) setCode(null);
  }, [user]);

  useEffect(() => {
    refresh().catch(() => setStatus({ linked: false, alertsEnabled: true, botNumber: null }));
  }, [refresh]);

  // Enquanto há um código ativo, verifica a cada 5s se o vínculo foi concluído
  useEffect(() => {
    if (!code || status?.linked) return;
    const id = setInterval(() => {
      if (Date.now() > code.expiresAt) {
        setCode(null);
        return;
      }
      refresh().catch(() => undefined);
    }, 5000);
    return () => clearInterval(id);
  }, [code, status?.linked, refresh]);

  const run = async (fn: (token: string) => Promise<void>, errorMsg: string) => {
    if (!user) return;
    setBusy(true);
    try {
      await fn(await user.getIdToken());
    } catch (error) {
      console.error(error);
      toast({ variant: "destructive", title: "Erro", description: errorMsg });
    } finally {
      setBusy(false);
    }
  };

  const generateCode = () =>
    run(async (token) => setCode(await createWhatsAppLinkCode(token)), "Não foi possível gerar o código.");

  const toggleAlerts = (enabled: boolean) =>
    run(async (token) => {
      await setWhatsAppAlerts(token, enabled);
      setStatus((s) => (s ? { ...s, alertsEnabled: enabled } : s));
    }, "Não foi possível salvar a preferência.");

  const unlink = () =>
    run(async (token) => {
      await unlinkWhatsApp(token);
      await refresh();
      toast({ title: "WhatsApp desvinculado." });
    }, "Não foi possível desvincular.");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-green-600" />
          WhatsApp
        </CardTitle>
        <CardDescription>
          Registre gastos e receitas, consulte seu saldo e receba alertas de contas e orçamentos
          conversando com o Fluxar no WhatsApp.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!status ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : status.linked ? (
          <>
            <p className="text-sm">
              Vinculado ao número <span className="font-semibold">{formatPhone(status.phone!)}</span>.
            </p>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label htmlFor="wa-alerts">Alertas diários</Label>
                <p className="text-xs text-muted-foreground">
                  Contas vencendo nos próximos 3 dias e orçamentos acima de 80%.
                </p>
              </div>
              <Switch id="wa-alerts" checked={status.alertsEnabled} onCheckedChange={toggleAlerts} disabled={busy} />
            </div>
            <div className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">
              Experimente mandar: <em>gastei 45 no mercado</em>, <em>saldo</em>, <em>resumo</em> ou <em>contas</em>.
            </div>
          </>
        ) : code ? (
          <div className="space-y-3">
            <p className="text-sm">Envie esta mensagem para o Fluxar no WhatsApp (válida por 15 minutos):</p>
            <div className="flex items-center gap-2">
              <code className="rounded-md bg-muted px-4 py-2 text-lg font-semibold tracking-widest">
                vincular {code.code}
              </code>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Copiar"
                onClick={() => navigator.clipboard.writeText(`vincular ${code.code}`)}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            {code.link && (
              <Button asChild className="bg-green-600 hover:bg-green-700">
                <a href={code.link} target="_blank" rel="noopener noreferrer">
                  Abrir no WhatsApp <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </Button>
            )}
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Aguardando sua mensagem…
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum número vinculado.</p>
        )}
      </CardContent>

      <CardFooter className="flex justify-end border-t px-6 py-4">
        {status?.linked ? (
          <Button variant="outline" onClick={unlink} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Desvincular
          </Button>
        ) : (
          <Button onClick={generateCode} disabled={busy || !status}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {code ? "Gerar novo código" : "Vincular WhatsApp"}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
