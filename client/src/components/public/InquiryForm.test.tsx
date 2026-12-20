import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InquiryForm } from './InquiryForm';

describe('InquiryForm validation', () => {
  it('requires name, email or phone, message, and privacy acceptance', () => {
    render(<InquiryForm />);
    fireEvent.click(screen.getByRole('button', { name: /submit inquiry/i }));

    expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
    expect(
      screen.getByText('Please provide at least an email address or a phone number.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Please enter a short message (at least 5 characters).')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Please acknowledge the privacy notice to continue.')
    ).toBeInTheDocument();
  });
});
