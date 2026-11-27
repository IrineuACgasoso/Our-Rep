import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Desmonta componentes renderizados entre testes (sem `globals: true`, o auto-cleanup
// do Testing Library não é registrado sozinho).
afterEach(() => cleanup());
