/**
 * A link that ends in `?for=Sarah` greets whoever opens it by name. Zuhayr writes such a link into a proposal.
 * Only letters, spaces and the marks that names have are kept, so nobody can put anything else on the page with a link.
 */
export const nameFrom = (search: string) => {
  const given = new URLSearchParams(search).get("for") ?? "";
  const name = given
    .normalize("NFC")
    .replace(/[^\p{L}\p{M} .'’-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 24)
    .trim();
  return /\p{L}/u.test(name) ? name : undefined;
};
