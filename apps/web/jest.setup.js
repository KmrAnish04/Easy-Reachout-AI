import '@testing-library/jest-dom';

// jsdom has no PointerEvent, which Base UI's radios and switches create.
window.PointerEvent ??= class PointerEvent extends MouseEvent {};
