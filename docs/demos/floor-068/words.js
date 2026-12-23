// Which language the floor speaks · MIT · AI-assisted · @5000user5000
export const en = new URLSearchParams(globalThis.location?.search ?? '').get('lang') === 'en';
export const t = (zh, english) => en ? english : zh;
