// AI 協助，原版已由層主審閱。固定對角 NE-SW，格外拒絕採樣。半徑 3450m 外留給封邊網格，不可當可走面。
export const step = 4, extent = 3584, size = 1793, radius = 3450
export function createHeight(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength !== size*size*2)
    throw new RangeError('Expected raw 1793x1793 Int16 little endian, centimetres')
  const raw = new DataView(buffer)
  const y = k => raw.getInt16(k*2,true) * .01
  return function height(x,z) {
    if (!(Math.abs(x)<=extent && Math.abs(z)<=extent)) return NaN
    const X=(x+extent)/step, Z=(z+extent)/step
    const i=Math.min(size-2,Math.floor(X)), j=Math.min(size-2,Math.floor(Z))
    const u=X-i,v=Z-j,k=i+j*size
    const b=y(k+1), c=y(k+size)
    return u+v<=1 ? (1-u-v)*y(k)+u*b+v*c : (u+v-1)*y(k+size+1)+(1-v)*b+(1-u)*c
  }
}
