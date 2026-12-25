// What a parent reads when signing in fails: one calm sentence per cause, never a raw
// provider error.
export type AccessFailure = { code?: string | undefined; status?: number | undefined; name?: string | undefined };

export function accessMessage(failure: AccessFailure, step: "send" | "code" | "password"): string {
  const { code, status, name } = failure;
  if (name === "AuthRetryableFetchError" || status === 0)
    return "Нет связи. Проверьте интернет и попробуйте ещё раз.";
  if (
    status === 429 ||
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit"
  )
    return "Слишком много попыток. Подождите минуту и попробуйте снова.";
  if (code === "email_address_invalid" || code === "validation_failed")
    return "Проверьте адрес почты — в нём, похоже, опечатка.";
  if (code === "signup_disabled" || code === "otp_disabled")
    return "Регистрация сейчас закрыта.";
  if (step === "code")
    return "Код не подошёл или уже устарел. Проверьте цифры или запросите новый.";
  if (step === "password") {
    if (code === "email_not_confirmed")
      return "Почта ещё не подтверждена. Войдите по коду из письма.";
    return "Почта или пароль не подошли.";
  }
  return "Не удалось отправить письмо. Попробуйте ещё раз.";
}

/** Digits only, as typed or pasted from the letter («123 456», «123-456»). */
export function codeDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, CODE_MAX);
}

export const CODE_MIN = 6;
export const CODE_MAX = 8;
export const RESEND_SECONDS = 60;
