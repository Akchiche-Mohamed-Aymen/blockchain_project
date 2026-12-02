tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#BAC3FF',
        'on-primary': '#001F90',
        'primary-container': '#7287FF',
        'on-primary-container': '#000635',
        'secondary': '#D0BCFF',
        'on-secondary': '#3C0091',
        'secondary-container': '#571BC1',
        'on-secondary-container': '#C4ABFF',
        'tertiary': '#7BD0FF',
        'on-tertiary': '#00354A',
        'tertiary-container': '#009BD1',
        'on-tertiary-container': '#000E17',
        'error': '#FFB2B7',
        'on-error': '#67001B',
        'error-container': '#92002A',
        'on-error-container': '#FFDADB',
        'success': '#4EDEA3',
        'on-success': '#003824',
        'success-container': '#005236',
        'on-success-container': '#6FFBBE',
        'background': '#0C1322',
        'on-background': '#DCE2F7',
        'surface': '#0C1322',
        'surface-dim': '#0C1322',
        'surface-bright': '#323949',
        'surface-container-lowest': '#070E1D',
        'surface-container-low': '#141B2B',
        'surface-container': '#191F2F',
        'surface-container-high': '#232A3A',
        'surface-container-highest': '#2E3545',
        'on-surface': '#DCE2F7',
        'surface-variant': '#444655',
        'on-surface-variant': '#C5C5D8',
        'outline': '#8E8FA1',
        'outline-variant': '#444655',
        'inverse-surface': '#DCE2F7',
        'inverse-on-surface': '#293040',
        'inverse-primary': '#2D4CE2'
      },
      borderRadius: {
        'sm': '6px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '20px',
        'full': '9999px'
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '48px',
        'page-margin': '24px'
      },
      fontFamily: {
        'display': ['"Alata"', 'sans-serif'],
        'headline': ['"Alata"', 'sans-serif'],
        'title': ['"Instrument Sans"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif']
      },
      fontSize: {
        'display-md': ['36px', { lineHeight: '44px', letterSpacing: '-0.5px', fontWeight: '400' }],
        'display-md-mobile': ['28px', { lineHeight: '36px', letterSpacing: '-0.25px', fontWeight: '400' }],
        'headline-lg': ['28px', { lineHeight: '36px', letterSpacing: '-0.25px', fontWeight: '400' }],
        'headline-md': ['22px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '400' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '21px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '600' }],
        'label-md': ['13px', { lineHeight: '18px', letterSpacing: '0.1px', fontWeight: '500' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '500' }]
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms'
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)'
      }
    }
  }
};