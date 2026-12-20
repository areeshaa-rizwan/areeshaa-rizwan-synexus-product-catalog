import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { ProductForm, type ProductFormValues } from '../../components/admin/ProductForm';
import { Skeleton } from '../../components/ui';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { ApiError, apiRequest } from '../../lib/api';
import type { AdminCategoryDTO, AdminProductDTO } from '../../types/api';

export function ProductCreatePage() {
  const navigate = useNavigate();
  const { site } = useSite();
  const { success } = useToast();

  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    apiRequest<{ success: true; data: AdminCategoryDTO[] }>('/admin/categories')
      .then((res) => setCategories(res.data))
      .catch(() => setServerError('Unable to load categories.'))
      .finally(() => setLoadingCats(false));
  }, []);

  const handleSubmit = async (values: ProductFormValues) => {
    setSubmitting(true);
    setServerError(null);
    setFieldErrors({});
    try {
      const res = await apiRequest<{ success: true; data: AdminProductDTO }>('/admin/products', {
        method: 'POST',
        body: {
          title: values.title,
          slug: values.slug || undefined,
          sku: values.sku || null,
          categoryId: values.categoryId,
          brand: values.brand,
          description: values.description,
          specifications: values.specifications,
          priceMode: values.priceMode,
          priceAmountMinor: values.priceAmountMinor,
          currency: values.currency,
          availability: values.availability,
          images: values.images.map(({ assetId, altText, order, isCover }) => ({
            assetId,
            altText,
            order,
            isCover
          })),
          isFeatured: values.isFeatured
        }
      });
      success(`Draft created for "${res.data.title}".`);
      navigate(`/admin/products/${res.data.id}/edit`);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setServerError('Unable to create product.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout
      title="New Product"
      subtitle="Creates a private draft until published"
      actions={
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Products
        </Link>
      }
    >
      {loadingCats ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <ProductForm
          categories={categories}
          defaultCurrency={site?.defaultCurrency ?? 'PKR'}
          onSubmit={handleSubmit}
          submitting={submitting}
          serverError={serverError}
          fieldErrors={fieldErrors}
          submitLabel="Create Draft"
        />
      )}
    </AdminLayout>
  );
}
