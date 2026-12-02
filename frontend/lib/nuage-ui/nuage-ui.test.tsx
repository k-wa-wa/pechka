import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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
  Spinner,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextArea,
  TextField,
  ToastProvider,
  Toggle,
  TopHeader,
  useToast,
} from "./index";

afterEach(cleanup);

function ToastTrigger() {
  const show = useToast();
  return <Button onClick={() => show("Saved", "success")}>Notify</Button>;
}

describe("@nuage/ui standard components", () => {
  it("renders Badge and Chip properly", () => {
    const { container, rerender } = render(<Badge count={0} />);
    expect(container.textContent).toBe("");
    rerender(
      <>
        <Badge count={120} />
        <Chip tone="success">Ready</Chip>
      </>,
    );
    expect(screen.getByText("99+")).toBeTruthy();
    expect(screen.getByText("Ready").getAttribute("data-tone")).toBe("success");
  });

  it("renders Button and IconButton with loading state", () => {
    const onClick = vi.fn();
    render(
      <>
        <Button loading onClick={onClick}>
          Send
        </Button>
        <IconButton label="Settings" icon={<span>gear</span>} onClick={onClick} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders Card as link when href is provided and interactive div otherwise", () => {
    const onClick = vi.fn();
    render(
      <>
        <Card href="/contents/abc" padding="none">
          Linked Card
        </Card>
        <Card onClick={onClick}>Clickable Card</Card>
      </>,
    );
    expect(screen.getByText("Linked Card").closest("a")?.getAttribute("href")).toBe(
      "/contents/abc",
    );
    fireEvent.click(screen.getByText("Clickable Card"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders TextField, TextArea, SelectField, FileField, SearchField", () => {
    const onSearch = vi.fn();
    const onSelect = vi.fn();
    render(
      <>
        <TextField label="Title" error="Required" />
        <TextArea label="Description" error="Too short" />
        <SelectField
          label="Sort"
          value="a"
          onChange={(e) => onSelect(e.target.value)}
          options={[
            { value: "a", label: "Alpha" },
            { value: "b", label: "Beta" },
          ]}
        />
        <FileField label="Media" hint="mp4 only" />
        <SearchField value="hello" onChange={onSearch} clearLabel="Clear" />
      </>,
    );

    expect(screen.getByLabelText("Title")).toBeTruthy();
    expect(screen.getByText("Required")).toBeTruthy();
    expect(screen.getByLabelText("Description")).toBeTruthy();
    expect(screen.getByText("Too short")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "b" } });
    expect(onSelect).toHaveBeenCalledWith("b");

    expect(screen.getByLabelText("Media")).toBeTruthy();
    expect(screen.getByText("mp4 only")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onSearch).toHaveBeenCalledWith("");
  });

  it("renders Modal with size and blocks closing when dismissible is false", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open onClose={onClose} title="Large Dialog" size="lg" dismissible={false}>
        <p>Body</p>
      </Modal>,
    );
    const dialog = screen.getByRole("dialog", { name: "Large Dialog" });
    expect(dialog.getAttribute("data-size")).toBe("lg");

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(document.querySelector(".nui-modal-backdrop")!);
    expect(onClose).not.toHaveBeenCalled();

    rerender(
      <Modal open onClose={onClose} title="Large Dialog" size="lg" dismissible={true}>
        <p>Body</p>
      </Modal>,
    );
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders TopHeader and toggles mobile drawer", () => {
    render(
      <TopHeader
        brand="pechka"
        navItems={[
          { href: "/", label: "Home" },
          { href: "/admin", label: "Admin" },
        ]}
        actions={<Button size="sm">Action</Button>}
      />,
    );

    expect(screen.getByText("pechka")).toBeTruthy();
    const menuBtn = screen.getByRole("button", { name: "Menu" });
    fireEvent.click(menuBtn);
    expect(screen.getByRole("navigation", { name: "Mobile navigation" })).toBeTruthy();
    fireEvent.click(menuBtn);
    expect(screen.queryByRole("navigation", { name: "Mobile navigation" })).toBeNull();
  });

  it("renders Table, Pagination, ProgressBar, Alert, Segmented, Toggle, List, Layout, and Toast", () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onSeg = vi.fn();
    const onToggle = vi.fn();

    render(
      <ToastProvider>
        <Container size="lg">
          <Stack gap={4}>
            <Grid minItemWidth={200}>
              <Card>Grid Item</Card>
            </Grid>
            <ProgressBar value={65} label="65%" />
            <Alert tone="warn">Warning message</Alert>
            <Segmented
              label="Filter"
              value="all"
              onChange={onSeg}
              options={[
                { value: "all", label: "All" },
                { value: "video", label: "Video" },
              ]}
            />
            <Toggle label="Enable" checked={false} onChange={onToggle} />
            <ListSection title="Items">
              <ListItem title="Item 1" to="/item/1" chevron />
              <ListItem title="Action Item" onClick={vi.fn()} />
            </ListSection>
            <Table>
              <TableHead>
                <TableHeaderCell>Col</TableHeaderCell>
              </TableHead>
              <TableBody>
                <TableRow>
                  <TableCell>Val</TableCell>
                </TableRow>
                <TableEmpty colSpan={1}>No more</TableEmpty>
              </TableBody>
            </Table>
            <Pagination
              page={2}
              totalPages={5}
              hasPrev={true}
              hasNext={true}
              onPrev={onPrev}
              onNext={onNext}
              prevLabel="Prev"
              nextLabel="Next"
              pageLabel="Page"
            />
            <Spinner />
            <LoadingState message="Loading..." />
            <EmptyState>Empty</EmptyState>
            <Skeleton width={100} />
            <ToastTrigger />
          </Stack>
        </Container>
      </ToastProvider>,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Item 1" }).getAttribute("href")).toBe("/item/1");
    expect(screen.getByRole("button", { name: "Action Item" })).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("65");
    expect(screen.getByRole("alert").textContent).toBe("Warning message");
    fireEvent.click(screen.getByRole("tab", { name: "Video" }));
    expect(onSeg).toHaveBeenCalledWith("video");
    fireEvent.click(screen.getByRole("switch", { name: "Enable" }));
    expect(onToggle).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: "Prev" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Notify" }));
    expect(screen.getByText("Saved")).toBeTruthy();
  });
});
