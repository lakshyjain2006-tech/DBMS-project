import axios from 'axios';

export const api = axios.create({ baseURL: '/api', timeout: 15000, withCredentials: true });
export const messageFor = error => error.response?.data?.error?.message || error.message || 'Something went wrong.';
export const get = async (path, options) => (await api.get(path, options)).data;
export const dataFor = async (path, options) => (await get(path, options)).data;
export async function downloadContacts() {
  const { data } = await api.get('/contacts/export', { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const link = Object.assign(document.createElement('a'), { href: url, download: 'connectly-contacts.csv' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
