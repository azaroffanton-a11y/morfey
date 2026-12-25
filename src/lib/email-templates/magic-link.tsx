import { Text } from "@react-email/components";
import { AccessEmail, type AccessEmailProps } from "./layout";

export function MagicLinkEmail(props: AccessEmailProps) {
  return <AccessEmail {...props} title="Ваш код для входа" preview="Код для входа в Морфея" buttonLabel="Войти в Морфея">
    <Text style={{ margin: "0", lineHeight: "1.7" }}>Введите этот одноразовый код на экране входа в Морфея.</Text>
  </AccessEmail>;
}

export default MagicLinkEmail;
