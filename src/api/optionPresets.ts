import { apiRequest, unwrapData } from '../lib/api'

export type OptionPreset = {
  id: string
  name: string
  optionName: string
  values: string[]
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type OptionPresetWrite = {
  name: string
  optionName: string
  values: string[]
  sortOrder?: number
}

export async function fetchOptionPresets(): Promise<OptionPreset[]> {
  const payload = await apiRequest<unknown>('/v1/option-presets')
  return unwrapData<OptionPreset[]>(payload)
}

export async function createOptionPreset(
  body: OptionPresetWrite,
): Promise<OptionPreset> {
  const payload = await apiRequest<unknown>('/v1/option-presets', {
    method: 'POST',
    body,
  })
  return unwrapData<OptionPreset>(payload)
}

export async function updateOptionPreset(
  id: string,
  body: Partial<OptionPresetWrite>,
): Promise<OptionPreset> {
  const payload = await apiRequest<unknown>(
    `/v1/option-presets/${encodeURIComponent(id)}`,
    { method: 'PATCH', body },
  )
  return unwrapData<OptionPreset>(payload)
}

export async function deleteOptionPreset(id: string): Promise<void> {
  await apiRequest(`/v1/option-presets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
