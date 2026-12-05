import { PageHeader } from '../components/admin/ui'
import { NoticeBanner } from '../components/NoticeBanner'
import { StoreProfileForm } from '../components/store/StoreProfileForm'
import { useNotice } from '../hooks/useNotice'

export function SettingsPage() {
  const { notice, showSuccess, showError, dismiss } = useNotice()

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <PageHeader
        title="Store profile"
        subtitle="Logo, colors, name, home section text, and contact details"
      />
      {notice ? <NoticeBanner notice={notice} onDismiss={dismiss} /> : null}
      <StoreProfileForm onSuccess={showSuccess} onError={showError} />
    </div>
  )
}
