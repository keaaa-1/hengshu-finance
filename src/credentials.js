export function passwordList(value) {
  return [...new Set(String(value || '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean))];
}

export async function pickServicePassword(db, product) {
  const list = passwordList(product?.login_password);
  if (!list.length) return '';
  const { results } = await db
    .prepare("SELECT login_password FROM services WHERE product_id = ? AND login_password IS NOT NULL AND login_password != ''")
    .bind(product.id)
    .all();
  const used = new Set((results || []).map((row) => row.login_password));
  return list.find((password) => !used.has(password)) || list[0];
}

export function serviceCredentials(service, product) {
  return {
    username: service.login_username || product?.login_username || 'root',
    password: service.login_password || passwordList(product?.login_password)[0] || '',
  };
}
