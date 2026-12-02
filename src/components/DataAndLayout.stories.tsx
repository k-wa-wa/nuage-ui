import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./Button.js";
import { Card } from "./Card.js";
import { Chip } from "./Badge.js";
import { Container, Grid, Stack } from "./Grid.js";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "./Table.js";

const meta: Meta = { title: "Components/DataAndLayout" };
export default meta;

export const LayoutPrimitives: StoryObj = {
  render: () => (
    <Container maxWidth="md">
      <Stack gap="lg">
        <Stack direction="row" justify="between" align="center" wrap>
          <strong>メディア一覧</strong>
          <Chip tone="accent">12 件</Chip>
        </Stack>
        <Grid minColWidth={220} gap="md">
          <Card href="#item-1">
            <strong>Item 1</strong>
            <p style={{ color: "var(--muted)" }}>詳細ページへ遷移するカード</p>
          </Card>
          <Card href="#item-2">
            <strong>Item 2</strong>
            <p style={{ color: "var(--muted)" }}>レスポンシブグリッド配置</p>
          </Card>
          <Card href="#item-3">
            <strong>Item 3</strong>
            <p style={{ color: "var(--muted)" }}>4px / 8px グリッド基準</p>
          </Card>
        </Grid>
      </Stack>
    </Container>
  ),
};

export const DataTable: StoryObj = {
  render: () => (
    <Container maxWidth="md">
      <Table>
        <TableHead>
          <TableRow>
            <TableHeaderCell>タイトル</TableHeaderCell>
            <TableHeaderCell>状態</TableHeaderCell>
            <TableHeaderCell>操作</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow onClick={() => undefined}>
            <TableCell>録画テスト #1</TableCell>
            <TableCell>
              <Chip tone="success">公開中</Chip>
            </TableCell>
            <TableCell>
              <Button size="sm" variant="ghost">
                編集
              </Button>
            </TableCell>
          </TableRow>
          <TableRow onClick={() => undefined}>
            <TableCell>エンコード待ち</TableCell>
            <TableCell>
              <Chip tone="blocked">処理中</Chip>
            </TableCell>
            <TableCell>
              <Button size="sm" variant="danger">
                中止
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Container>
  ),
};
