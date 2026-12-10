export function FieldError({ id, message }) {
  return message ? <p className="analyzer-error" id={id} role="alert">{message}</p> : null
}
