/// <reference types="@testing-library/jest-dom" />

declare module '*.css' {
  const content: { [className: string]: string };
  export default content;
}
