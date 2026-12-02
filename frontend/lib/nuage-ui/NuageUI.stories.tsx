import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Settings } from "lucide-react";
import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  Container,
  EmptyState,
  FileField,
  Grid,
  IconButton,
  ListItem,
  ListSection,
  LoadingState,
  Modal,
  Pagination,
  ProgressBar,
  SearchField,
  Segmented,
  SelectField,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextArea,
  TextField,
  Toggle,
  TopHeader,
  useToast,
} from "./index";

const meta: Meta = {
  title: "NuageUI/Overview",
  parameters: { layout: "fullscreen" },
};

export default meta;

function NuageShowcase() {
  const [seg, setSeg] = useState("all");
  const [query, setQuery] = useState("");
  const [toggle, setToggle] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const showToast = useToast();

  return (
    <div>
      <TopHeader
        brand="pechka"
        navItems={[
          { href: "/", label: "ホーム" },
          { href: "/admin", label: "管理画面" },
        ]}
        actions={
          <IconButton
            label="設定"
            variant="outline"
            icon={<Settings size={16} aria-hidden="true" />}
          />
        }
      />

      <Container size="lg">
        <Stack gap={6}>
          <Stack direction="row" gap={2} wrap align="center">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button loading>Loading</Button>
            <Badge count={5} />
            <Chip tone="accent">Video</Chip>
            <Chip tone="success">Ready</Chip>
            <Chip tone="blocked">Pending</Chip>
            <Chip tone="warn">Error</Chip>
          </Stack>

          <Segmented
            label="種別"
            value={seg}
            onChange={setSeg}
            options={[
              { value: "all", label: "すべて" },
              { value: "video", label: "Video" },
              { value: "document", label: "Document" },
            ]}
          />

          <Grid minItemWidth={240} gap="md">
            <Card interactive>
              <Stack gap={2}>
                <strong>Interactive Card</strong>
                <span style={{ color: "var(--muted)", fontSize: "var(--text-sm)" }}>
                  Hover and press feedback
                </span>
              </Stack>
            </Card>
            <Card>
              <Stack gap={2}>
                <ProgressBar value={72} label="アップロード中 72%" />
                <Alert tone="warn">エラー通知サンプル</Alert>
              </Stack>
            </Card>
          </Grid>

          <Stack gap={3} style={{ maxWidth: 480 }}>
            <SearchField value={query} onChange={setQuery} />
            <TextField label="タイトル" placeholder="タイトルを入力" />
            <TextArea label="説明" rows={3} placeholder="説明を入力" />
            <SelectField
              label="チャンネル"
              options={[
                { value: "bluray", label: "Blu-ray (bluray)" },
                { value: "tech-feed", label: "Tech Feed (tech-feed)" },
              ]}
            />
            <FileField label="ファイル" hint="mp4 / .md / .pdf" />
            <Toggle label="有効化" checked={toggle} onChange={setToggle} />
          </Stack>

          <ListSection title="設定項目">
            <ListItem title="日本語" selected emphasized />
            <ListItem title="English" chevron />
          </ListSection>

          <Table>
            <TableHead>
              <TableHeaderCell>タイトル</TableHeaderCell>
              <TableHeaderCell>ステータス</TableHeaderCell>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell>サンプル動画</TableCell>
                <TableCell>
                  <Chip tone="success">Ready</Chip>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <Pagination
            page={1}
            totalPages={3}
            hasPrev={false}
            hasNext={true}
            onPrev={() => {}}
            onNext={() => {}}
          />

          <Stack direction="row" gap={3}>
            <Button onClick={() => setModalOpen(true)}>モーダルを開く</Button>
            <Button onClick={() => showToast("保存しました", "success")}>トースト表示</Button>
          </Stack>

          <LoadingState message="読み込み中..." />
          <EmptyState>コンテンツがありません</EmptyState>
          <Skeleton width="60%" />
        </Stack>
      </Container>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="サンプルモーダル"
        footer={<Button onClick={() => setModalOpen(false)}>閉じる</Button>}
      >
        <p style={{ margin: 0 }}>標準モーダルの中身です。</p>
      </Modal>
    </div>
  );
}

export const Default: StoryObj = {
  render: () => <NuageShowcase />,
};
