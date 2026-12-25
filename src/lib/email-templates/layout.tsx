import type { ReactNode } from "react";
import { Body, Button, Container, Head, Heading, Html, Link, Preview, Section, Text } from "@react-email/components";

export interface AccessEmailProps {
  siteName?: string;
  siteUrl?: string;
  recipient?: string;
  confirmationUrl?: string;
  token?: string;
}

export function AccessEmail({ title, preview, children, token, confirmationUrl, buttonLabel = "Продолжить", note = "Если вы не запрашивали это письмо, просто проигнорируйте его. Никому не сообщайте код.", }: AccessEmailProps & { title: string; preview: string; children: ReactNode; buttonLabel?: string; note?: string }) {
  return (
    <Html lang="ru" dir="ltr">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ margin: "0", backgroundColor: "#080a12", fontFamily: "Arial, Helvetica, sans-serif", color: "#ececf2" }}>
        <Container style={{ maxWidth: "480px", padding: "48px 24px" }}>
          <Text style={{ margin: "0 0 40px", color: "#e4e1f2", fontFamily: "Georgia, serif", fontSize: "30px", letterSpacing: "1px" }}>Морфей</Text>
          <Heading style={{ margin: "0 0 20px", fontSize: "26px", lineHeight: "1.3", fontWeight: "500" }}>{title}</Heading>
          <Section style={{ color: "#b8b8c8", fontSize: "16px", lineHeight: "1.7" }}>{children}</Section>
          {token && <Text style={{ backgroundColor: "#151724", border: "1px solid #303247", borderRadius: "16px", padding: "24px 12px", margin: "28px 0", color: "#f4f2fc", fontSize: "32px", fontFamily: "Courier New, monospace", letterSpacing: "6px", textAlign: "center" }}>{token}</Text>}
          {confirmationUrl && <>
            {token && <Text style={{ color: "#9898ad", fontSize: "14px", lineHeight: "1.6" }}>Или продолжите по ссылке на этом устройстве.</Text>}
            <Button href={confirmationUrl} style={{ backgroundColor: "#e4e1f2", color: "#171521", borderRadius: "12px", padding: "16px 24px", fontSize: "15px", textDecoration: "none" }}>{buttonLabel}</Button>
          </>}
          <Text style={{ margin: "32px 0 0", color: "#9898ad", fontSize: "13px", lineHeight: "1.7" }}>{note}</Text>
          <Text style={{ margin: "36px 0 0", paddingTop: "24px", borderTop: "1px solid #252737", fontSize: "12px", color: "#9898ad" }}><Link href="https://morfey.kids" style={{ color: "#b8b8c8", textDecoration: "none" }}>morfey.kids</Link> · Сказки, которые начинаются с разговора</Text>
        </Container>
      </Body>
    </Html>
  );
}
