import { fireEvent, render, screen } from '@testing-library/react';
import { Plus } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('renders the primary variant with type="button" by default', () => {
    render(<Button>Save</Button>);

    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('bg-brand', 'text-white', 'h-10');
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button).toBeEnabled();
  });

  it.each([
    { variant: 'secondary' as const, classes: ['bg-surface', 'border-line', 'text-ink'] },
    { variant: 'ghost' as const, classes: ['text-soft'] },
    { variant: 'danger' as const, classes: ['bg-danger', 'text-white'] },
    { variant: 'subtle' as const, classes: ['bg-brand-soft', 'text-brand'] },
  ])('renders the $variant variant', ({ variant, classes }) => {
    render(<Button variant={variant}>Action</Button>);
    expect(screen.getByRole('button', { name: 'Action' })).toHaveClass(...classes);
  });

  it.each([
    { size: 'sm' as const, expected: 'h-8' },
    { size: 'lg' as const, expected: 'h-11' },
  ])('renders the $size size', ({ size, expected }) => {
    render(<Button size={size}>Action</Button>);
    expect(screen.getByRole('button', { name: 'Action' })).toHaveClass(expected);
  });

  it('disables the button and sets aria-busy while loading', () => {
    render(<Button loading>Saving</Button>);

    const button = screen.getByRole('button', { name: 'Saving' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    // The loading spinner is decorative; aria-busy carries the state.
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('does not fire onClick while loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saving
      </Button>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Saving' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders left and right Lucide icons as decorative', () => {
    render(
      <Button icon={Plus} iconRight={Plus}>
        New patient
      </Button>
    );

    const button = screen.getByRole('button', { name: 'New patient' });
    const icons = button.querySelectorAll('svg');
    expect(icons).toHaveLength(2);
    icons.forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });

  it('forwards refs to the underlying button element', () => {
    const ref = { current: null as HTMLButtonElement | null };
    render(<Button ref={ref}>Focusable</Button>);
    expect(ref.current).toBe(screen.getByRole('button', { name: 'Focusable' }));
  });
});
