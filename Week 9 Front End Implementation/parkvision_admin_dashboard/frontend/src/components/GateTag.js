import React from 'react';
import LoginOutlined from '@mui/icons-material/LoginOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import { gateLabel } from '../utils/format';

// Shows which gate read the car: Entry (coming in) or Exit (leaving).
const GateTag = ({ gate }) => {
  const Icon = gate === 'exit' ? LogoutOutlined : LoginOutlined;
  return (
    <span className={`gate-tag gate-${gate}`}>
      <Icon fontSize="inherit" /> {gateLabel(gate)}
    </span>
  );
};

export default GateTag;
