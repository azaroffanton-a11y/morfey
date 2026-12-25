import { Text } from "@react-email/components";
import { AccessEmail, type AccessEmailProps } from "./layout";

export function EmailChangeEmail({ oldEmail, newEmail, email: _email, ...props }: AccessEmailProps & { oldEmail: string; newEmail: string; email: string }) {
  return <AccessEmail {...props} title="Подтвердите смену почты" preview="Смена почты в Морфее" buttonLabel="Подтвердить смену почты" note="Если вы не запрашивали смену почты, не подтверждайте её. Никому не сообщайте код.">
    <Text style={{ margin: "0", lineHeight: "1.7" }}>Вы запросили смену почты с {oldEmail} на {newEmail}. Подтвердите изменение по ссылке в этом письме.</Text>
  </AccessEmail>;
}

export default EmailChangeEmail;
