import { Text } from "@react-email/components";
import { AccessEmail, type AccessEmailProps } from "./layout";

export function ReauthenticationEmail(props: AccessEmailProps) {
  return <AccessEmail {...props} title="Подтвердите действие" preview="Код подтверждения в Морфее" buttonLabel="Подтвердить">
    <Text style={{ margin: "0", lineHeight: "1.7" }}>Введите этот код, чтобы подтвердить действие в вашем аккаунте.</Text>
  </AccessEmail>;
}

export default ReauthenticationEmail;
