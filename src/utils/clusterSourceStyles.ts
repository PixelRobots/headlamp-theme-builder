// Headlamp 0.47's cluster source uses text.secondary instead of the sidebar colour.
export const CLUSTER_SOURCE_STYLE_ID = 'headlamp-theme-builder-cluster-source';
export const CLUSTER_SOURCE_CSS =
  '.MuiListItemButton-root .MuiListItemText-secondary .MuiTypography-caption + .MuiTypography-caption { color: inherit; }';

export function installClusterSourceStyles(): void {
  if (document.getElementById(CLUSTER_SOURCE_STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = CLUSTER_SOURCE_STYLE_ID;
  style.textContent = CLUSTER_SOURCE_CSS;
  document.head.appendChild(style);
}
