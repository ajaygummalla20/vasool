export function calculate(
  total: string,
  paid: string,
  due: string,
  today: string,
) {
  const valid = /^\d{1,10}(\.\d{1,2})?$/;
  if (!valid.test(total) || !valid.test(paid || "0") || Number(total) <= 0)
    return {
      error:
        "Use a positive total and non-negative payments with up to two decimal places.",
    } as const;
  const balance =
    (Math.round(Number(total) * 100) - Math.round(Number(paid) * 100)) / 100;
  if (balance < 0)
    return { error: "Payments exceed the invoice amount." } as const;
  const days = (Date.parse(today) - Date.parse(due)) / 86400000;
  if (
    !Number.isInteger(days) ||
    new Date(due).toISOString().slice(0, 10) !== due
  )
    return { error: "Choose a valid due date." } as const;
  return { balance, days } as const;
}
