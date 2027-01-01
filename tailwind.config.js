/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './*.tsx', './components/**/*.tsx'],
  theme: { extend: { screens: { tab: { raw: '(min-width: 640px) and (min-height: 760px)' } } } }, // tablette
};
