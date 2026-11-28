import { alpha } from '@mui/material/styles';
import { tokens } from '../theme';

export const vpsStateStyle = state => {
  if (state === 'Running') {
    return {
      color: tokens.success,
      borderColor: alpha(tokens.success, 0.28),
      bgcolor: alpha(tokens.success, 0.12),
    };
  }
  if (['Blocked', 'Failed', 'Error'].includes(state)) {
    return {
      color: tokens.error,
      borderColor: alpha(tokens.error, 0.28),
      bgcolor: alpha(tokens.error, 0.12),
    };
  }
  if (['Paused', 'Stopping', 'Cooldown'].includes(state)) {
    return {
      color: tokens.warning,
      borderColor: alpha(tokens.warning, 0.28),
      bgcolor: alpha(tokens.warning, 0.12),
    };
  }
  return {
    color: tokens.textSecondary,
    borderColor: tokens.outline,
    bgcolor: 'rgba(255,255,255,0.06)',
  };
};

export const vpsWorkloadStyle = running => {
  if (running == null) {
    return { label: 'Status unknown', color: 'text.secondary', borderColor: 'divider', backgroundImage: 'none' };
  }
  const [label, color] = running === 0
    ? ['Idle', tokens.blue]
    : running === 1
      ? ['Lightly busy', tokens.warning]
      : ['Busy', tokens.error];
  const tint = alpha(color, 0.06);
  return {
    label,
    color,
    borderColor: alpha(color, 0.28),
    backgroundImage: `linear-gradient(${tint}, ${tint})`,
  };
};

export const vpsStopStyle = {
  color: tokens.error,
  '&:hover': { bgcolor: alpha(tokens.error, 0.12) },
  '&.Mui-disabled': { color: tokens.textDisabled },
};

export const vpsResumeStyle = {
  color: tokens.success,
  '&:hover': { bgcolor: alpha(tokens.success, 0.12) },
  '&.Mui-disabled': { color: tokens.textDisabled },
};

export const vpsWarningActionStyle = {
  color: tokens.warning,
  '&:hover': { bgcolor: alpha(tokens.warning, 0.12) },
  '&.Mui-disabled': { color: tokens.textDisabled },
};
