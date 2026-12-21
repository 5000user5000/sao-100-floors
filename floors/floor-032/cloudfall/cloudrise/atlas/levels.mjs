// ai_assisted: true, human_reviewed: false
export const floors = ['塔基', '第一圈', '第二圈', '第三圈', '第四圈', '集水庭']
export const band = (y) => (y < 0.1 ? 0 : y >= 309.75 ? 5 : Math.ceil(y / 77.5))
export function towerFloor(id) {
  const n = Number(id.slice(1))
  if (n >= 53 && n <= 180) return 1 + Math.floor((n - 53) / 32)
  if (n >= 184 && n <= 311) return 1 + Math.floor((n - 184) / 32)
  return ['L181', 'L312', 'L182', 'lock'].includes(id) ? 5 : 0
}
