/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      screens: {
        // Used by the header so the upload label appears on large phones.
        xs: '480px',
      },
      colors: {
        // --- Ledger semantic tokens ---
        paper: 'var(--paper)',
        'paper-raised': 'var(--paper-raised)',
        'paper-sunken': 'var(--paper-sunken)',
        ink: 'var(--ink)',
        'ink-soft': 'var(--ink-soft)',
        'ink-faint': 'var(--ink-faint)',
        rule: 'var(--rule)',
        'rule-strong': 'var(--rule-strong)',
        stamp: 'var(--stamp)',
        'stamp-deep': 'var(--stamp-deep)',
        credit: 'var(--credit)',
        debit: 'var(--debit)',
        warn: 'var(--warn)',

        // --- Legacy scale remap (keeps existing utilities on-theme) ---
        // `white` becomes ink so dark-on-light text stays legible.
        white: '#18251F',
        gray: {
          50: '#F5F6F1', 100: '#EEF0E8', 200: '#DFE1D6', 300: '#C9CCC0',
          400: '#8A968E', 500: '#6E7A73', 600: '#5A665F', 700: '#C4C7BA',
          800: '#D3D5C9', 900: '#E1E3DA', 950: '#D8DAD0',
        },
        slate: {
          50: '#F6F7F2', 100: '#EEF0E8', 200: '#2E3A34', 300: '#41504A',
          400: '#6E7A73', 500: '#7E8B84', 600: '#93A099', 700: '#C4C7BA',
          800: '#D3D5C9', 900: '#E1E3DA', 950: '#D8DAD0',
        },
        emerald: {
          300: '#2A8460', 400: '#1C6B4A', 500: '#185B3F', 600: '#134A33',
          700: '#0F3D2A', 800: '#0C3122', 900: '#09261A', 950: '#DCE6DF',
        },
        teal: {
          300: '#3B5BD0', 400: '#203FB8', 500: '#18328F', 600: '#142A78',
          700: '#112363', 800: '#0E1C50', 900: '#0B163D', 950: '#DEE3F5',
        },
        cyan: {
          300: '#3B5BD0', 400: '#203FB8', 500: '#18328F', 600: '#142A78',
          700: '#112363', 800: '#0E1C50', 900: '#0B163D', 950: '#DEE3F5',
        },
        rose: {
          300: '#C64A3B', 400: '#B23A2C', 500: '#9A2F23', 600: '#7F2419',
          700: '#6A1E15', 800: '#551811', 900: '#40120D', 950: '#F3DEDA',
        },
        amber: {
          300: '#8F600E', 400: '#8F600E', 500: '#7A520C', 600: '#654408',
          700: '#523606', 800: '#3F2A05', 900: '#2C1D03', 950: '#F4E7CF',
        },
        indigo: {
          300: '#3B5BD0', 400: '#203FB8', 500: '#18328F', 600: '#142A78',
          700: '#112363', 800: '#0E1C50', 900: '#0B163D', 950: '#DEE3F5',
        },
        violet: {
          300: '#6B4FA8', 400: '#5A3F96', 500: '#4A3380', 600: '#3B2868',
          700: '#2E1F52', 800: '#22173D', 900: '#170F28', 950: '#E6E0F0',
        },
        sky: {
          300: '#3B5BD0', 400: '#203FB8', 500: '#18328F', 600: '#142A78',
          700: '#112363', 800: '#0E1C50', 900: '#0B163D', 950: '#DEE3F5',
        },
        pink: {
          300: '#A8457A', 400: '#8F3A67', 500: '#773055', 600: '#5F2644',
          700: '#4A1D34', 800: '#361525', 900: '#230D18', 950: '#F1DCE7',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        sheet: '6px',
      },
      boxShadow: {
        sheet: '0 1px 0 0 rgba(24, 37, 31, 0.06), 0 1px 3px 0 rgba(24, 37, 31, 0.05)',
        'sheet-hover': '0 2px 0 0 rgba(24, 37, 31, 0.08), 0 4px 10px -4px rgba(24, 37, 31, 0.12)',
      },
    },
  },
  plugins: [],
};
