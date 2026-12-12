// Match only fields already supplied to this view by the authorized endpoint.
export function recordMatcher(input: string) {
  const fold = (value: string) => value.toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replaceAll("đ", "d");
  const terms = fold(input.trim()).split(/\s+/);
  return (...fields: (string | null | undefined)[]) => {
    if (!terms[0]) return true;
    const text = fold(fields.join(" "));
    return terms.every((word) => text.includes(word));
  };
}
