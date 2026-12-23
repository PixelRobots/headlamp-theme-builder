import Box from '@mui/material/Box';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';

export type WorkspacePane = 'editor' | 'preview';

interface Props {
  active: 'light' | 'dark';
  onActiveChange: (value: 'light' | 'dark') => void;
  pane: WorkspacePane;
  onPaneChange: (value: WorkspacePane) => void;
}

export default function WorkspaceControls({ active, onActiveChange, pane, onPaneChange }: Props) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 1,
        px: 2,
        py: 1,
        borderBottom: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        flexShrink: 0,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography variant="caption" color="text.secondary">Theme variant</Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={active}
          onChange={(_, value: 'light' | 'dark' | null) => value && onActiveChange(value)}
          aria-label="Theme variant"
        >
          <ToggleButton value="light">Light</ToggleButton>
          <ToggleButton value="dark">Dark</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      <Box sx={{ display: 'none', '@container (max-width: 800px)': { display: 'block' } }}>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={pane}
          onChange={(_, value: WorkspacePane | null) => value && onPaneChange(value)}
          aria-label="Workspace view"
        >
          <ToggleButton value="editor">Editor</ToggleButton>
          <ToggleButton value="preview">Preview</ToggleButton>
        </ToggleButtonGroup>
      </Box>
    </Box>
  );
}
