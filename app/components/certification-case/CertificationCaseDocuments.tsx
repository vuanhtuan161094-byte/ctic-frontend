import { useLanguage } from "../../lib/ui-language";
import { getErrorMessage } from "../../lib/api";
import { isPdfDocument, downloadDocumentFile,openDocumentFile,previewDocumentFile } from "../../lib/document-file-client";
import { Typography,message } from "antd";

import { EvidenceList, SectionHeader } from "../design-system";
import { DOCUMENT_GROUP_LABELS, formatCaseDate } from "./case-model";
import type { CertificationCaseProjectedFile, CertificationCaseWorkspaceProjection } from "./types";

export function CertificationCaseDocuments({ data, onOpenFile }: { data: CertificationCaseWorkspaceProjection; onOpenFile: (file: CertificationCaseProjectedFile,download?:boolean) => void }) {
  const {displayLabel:l}=useLanguage();
  const visibleGroups = data.document_summary.groups.filter((group) => group.count > 0);

  return (
    <div className="cmp-case-area" data-case-area="documents">
      <section className="cmp-case-section">
        <SectionHeader
          title={l("Tài liệu")}
          description={l("Tệp hiện hành")+" · "+data.document_summary.total}
        />
        {visibleGroups.length ? (
          <div className="cmp-case-document-groups">
            {visibleGroups.map((group) => (
              <section className="cmp-case-document-group" key={group.key} data-document-ready={group.ready}>
                <SectionHeader title={l(DOCUMENT_GROUP_LABELS[group.key])} description={group.count+" · "+l(group.ready ? "Tệp hiện hành" : "Chưa sẵn sàng")} />
                <EvidenceList items={group.items.map((file) => ({
                  key: file.id,
                  name: file.original_name,
                  owner: l("Phiên bản")+" "+file.version_no,
                  metadata: formatCaseDate(file.uploaded_at),
                  preview: isPdfDocument(file.original_name) ? () => onOpenFile(file) : undefined,
                  download: () => onOpenFile(file,true),
                }))} />
              </section>
            ))}
          </div>
        ) : <Typography.Text type="secondary">Chưa có tệp hiện hành được liên kết với hồ sơ này.</Typography.Text>}
      </section>
    </div>
  );
}

export const openCaseFile = async (file: CertificationCaseProjectedFile, download=false) => {
    try {
      const request = { url: `/document-files/${file.id}/download`, filename: file.original_name };
      if(download) await downloadDocumentFile(request);
      else if (isPdfDocument(file.original_name)) await previewDocumentFile({ ...request, title: file.original_name });
      else await openDocumentFile(request);
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  };
