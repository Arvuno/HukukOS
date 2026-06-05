import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WizardStep } from '@/components/wizard/wizard-step';

describe('WizardStep', () => {
  it('renders title, description, and children', () => {
    render(
      <WizardStep title="Başlık" description="Açıklama metni">
        <p>içerik</p>
      </WizardStep>,
    );
    expect(screen.getByTestId('wizard-step')).toBeInTheDocument();
    expect(screen.getByText('Başlık')).toBeInTheDocument();
    expect(screen.getByText('Açıklama metni')).toBeInTheDocument();
    expect(screen.getByText('içerik')).toBeInTheDocument();
  });
});
