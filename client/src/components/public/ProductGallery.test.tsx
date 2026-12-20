import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductGallery } from './ProductGallery';

describe('ProductGallery keyboard navigation', () => {
  const images = [
    { id: '1', url: '/img1.jpg', format: 'jpeg', width: 800, height: 600, altText: 'Front view', order: 0, isCover: true },
    { id: '2', url: '/img2.jpg', format: 'jpeg', width: 800, height: 600, altText: 'Side view', order: 1, isCover: false }
  ];

  it('navigates between images using ArrowRight and ArrowLeft keys', () => {
    render(<ProductGallery images={images} productTitle="Test Appliance" />);
    const region = screen.getByRole('region');
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.getAllByAltText('Side view')).toHaveLength(2);
    expect(screen.getByRole('tab', { name: /view image 2/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getAllByAltText('Front view')).toHaveLength(2);
    expect(screen.getByRole('tab', { name: /view image 1/i })).toHaveAttribute('aria-selected', 'true');
  });
});
