import { Text } from "@react-email/components";
import { AccessEmail, type AccessEmailProps } from "./layout";

export function InviteEmail(props: AccessEmailProps) {
  return <AccessEmail {...props} title="Вас пригласили в Морфея" preview="Приглашение в Морфея" buttonLabel="Принять приглашение">
    <Text style={{ margin: "0", lineHeight: "1.7" }}>Здесь вечер начинается с разговора, а продолжается вашей собственной сказкой. Подтвердите приглашение по ссылке.</Text>
  </AccessEmail>;
}

export default InviteEmail;
