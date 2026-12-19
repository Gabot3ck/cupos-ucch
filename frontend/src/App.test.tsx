import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('muestra el título de la herramienta', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Cupos que no se pierden' })).toBeInTheDocument();
  });
  it('avisa que la demo está en construcción', () => {
    render(<App />);
    expect(screen.getByText('Demo en construcción')).toBeInTheDocument();
  });
  it('enlaza la documentación de la API', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Documentación de la API' })).toHaveAttribute('href', '/api/docs');
  });
});
