// Snapshots and descriptors as tests build them: a stored step holds only the
// settings a test names, as a step written by an older build does, so the
// partial edit stands in for core's DevelopParams here and nowhere else.

import type { DevelopParams, EditSnapshot, ParamDescriptor } from "../../src/safelight";

/** A stored edit's settings by key, masks included: whatever a test sets. */
export type StoredParams = Readonly<Record<string, unknown>>;

export const snapshot = (
  label: string,
  params: StoredParams = {},
  paramBag: EditSnapshot["paramBag"] = {},
  extra: Partial<EditSnapshot> = {},
): EditSnapshot => ({ timestamp: 0, label, params: params as unknown as DevelopParams, paramBag, ...extra });

/** A float uniform of an extension stage, named as `fields` says. */
export const descriptor = (
  fields: Pick<ParamDescriptor, "qualifiedKey" | "localKey" | "stageId" | "stageName" | "extensionName" | "default"> &
    Partial<ParamDescriptor>,
): ParamDescriptor => ({ extensionId: fields.stageId, glslType: "float", computed: false, ...fields });
