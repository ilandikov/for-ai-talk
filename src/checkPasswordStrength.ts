export function checkPasswordStrength(password: string): string {
  if (password.length < 6) {
    return "too short";
  }

  let hasUpper = false;
  let hasLower = false;
  let hasDigit = false;

  for (const char of password) {
    if (/[A-Z]/.test(char)) hasUpper = true;
    else if (/[a-z]/.test(char)) hasLower = true;
    else if (/[0-9]/.test(char)) hasDigit = true;
  }

  if (!hasUpper || !hasLower || !hasDigit) {
    return "weak";
  }

  if (password.length < 10) {
    return "medium";
  }

  return "strong";
}
