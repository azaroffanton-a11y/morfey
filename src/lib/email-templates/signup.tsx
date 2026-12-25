import { Text } from "@react-email/components";
import { AccessEmail, type AccessEmailProps } from "./layout";

export function SignupEmail(props: AccessEmailProps) {
  return <AccessEmail {...props} title="Подтвердите почту" preview="Код для создания аккаунта в Морфее" buttonLabel="Подтвердить почту">
    <Text style={{ margin: "0", lineHeight: "1.7" }}>Введите код на экране регистрации. Пароль придумывать не нужно.</Text>
  </AccessEmail>;
}

export default SignupEmail;
