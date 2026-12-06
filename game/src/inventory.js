// The inventory strip: exactly two objects, lamp oil and a wick — the two tools the
// lamp needs. A slot is clicked to pick the tool up (selectedItem), then a hotspot is
// clicked with Use to apply it. Empty slots say EMPTY, honestly, until the shed is opened.
export const ITEMS = [
  { id: 'oil', name: 'Lamp Oil' },
  { id: 'wick', name: 'Wick' },
];

export function inventoryList(state) {
  return ITEMS.map((item) => ({ ...item, have: Boolean(state.inventory[item.id]) }));
}

export function selectItem(state, itemId) {
  if (!state.inventory[itemId]) return false;
  state.selectedItem = state.selectedItem === itemId ? null : itemId;
  return true;
}

export function useItemOnHotspot(world, hotspot) {
  // The world applies the selected item when the lamp is the target; other hotspots
  // answer with a plain line. Returns true when an item was spent or fitted.
  return world.doAction(hotspot, 'Use');
}
