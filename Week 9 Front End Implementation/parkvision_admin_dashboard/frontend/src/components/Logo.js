import React from 'react';

const Logo = ({ size = 32 }) => (
  <span className="logo-mark" style={{ width: size, height: size, fontSize: size * 0.56 }} aria-hidden="true">
    P
  </span>
);

export default Logo;
