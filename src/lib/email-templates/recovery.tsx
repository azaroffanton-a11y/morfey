import { Text } from "@react-email/components";
import { AccessEmail, type AccessEmailProps } from "./layout";

export function RecoveryEmail(props: AccessEmailProps) {
  return <AccessEmail {...props} title="Восстановление доступа" preview="Восстановление доступа к Морфею" buttonLabel="Восстановить доступ">
    <Text style={{ margin: "0", lineHeight: "1.7" }}>Вы запросили восстановление доступа. Продолжите по ссылке. Для обычного входа теперь достаточно кода из письма — пароль не нужен.</Text>
  </AccessEmail>;
}

export default RecoveryEmail;
