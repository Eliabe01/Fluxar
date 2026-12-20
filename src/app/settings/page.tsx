"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ProfileSettingsForm } from "@/components/settings/profile-form";
import { PasswordSettingsForm } from "@/components/settings/password-form";
import { ResetDataCard } from "@/components/settings/reset-data-card";
import { DeleteAccountCard } from "@/components/settings/delete-account-card";
import { GamificationCard } from "@/components/settings/gamification-card";
import { SubscriptionCard } from "@/components/settings/subscription-card";
import { WhatsAppCard } from "@/components/settings/whatsapp-card";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-3xl font-bold tracking-tight">Configurações</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie as configurações da sua conta e preferências.
        </p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-5 max-w-2xl">
          <TabsTrigger value="profile">Perfil</TabsTrigger>
          <TabsTrigger value="subscription">Assinatura</TabsTrigger>
          <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
          <TabsTrigger value="password">
            Senha
          </TabsTrigger>
          <TabsTrigger value="account">
            Conta
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <div className="space-y-6">
            <GamificationCard />
            <Card>
              <CardHeader>
                <CardTitle>Perfil</CardTitle>
                <CardDescription>
                  Atualize as informações do seu perfil.
                </CardDescription>
              </CardHeader>
              <ProfileSettingsForm />
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="subscription">
           <SubscriptionCard />
        </TabsContent>
        <TabsContent value="whatsapp">
          <WhatsAppCard />
        </TabsContent>
        <TabsContent value="password">
          <Card>
            <CardHeader>
              <CardTitle>Senha</CardTitle>
              <CardDescription>
                Altere sua senha. Certifique-se de usar uma senha forte.
              </CardDescription>
            </CardHeader>
            <PasswordSettingsForm />
          </Card>
        </TabsContent>
        <TabsContent value="account">
          <div className="space-y-6">
            <ResetDataCard />
            <DeleteAccountCard />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
