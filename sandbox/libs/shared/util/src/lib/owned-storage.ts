/**
 * The only place allowed to touch sessionStorage. Keys always carry their owner,
 * the flow and the flow id, so no other flow can read them.
 */
export function ownedStorage(owner: string, flow: string, flowId: string) {
  const key = (name: string) => `${owner}.${flow}.${flowId}.${name}`;
  return {
    get: (name: string): string | null => sessionStorage.getItem(key(name)),
    set: (name: string, value: string): void => sessionStorage.setItem(key(name), value),
  };
}
