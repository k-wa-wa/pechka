import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  Alert,
  BackButton,
  Button,
  Card,
  Chip,
  FileField,
  Modal,
  Pagination,
  ProgressBar,
  Segmented,
  SelectField,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextArea,
  ToastProvider,
  useToast,
} from "./index";

function ToastHarness() {
  const show = useToast();
  return (
    <Button variant="primary" onClick={() => show("Saved!", "success")}>
      Trigger
    </Button>
  );
}

describe("@/ui components", () => {
  it("renders SelectField, TextArea with label/error, and FileField", () => {
    const onChange = vi.fn();
    render(
      <>
        <SelectField
          label="Sort"
          value="a"
          onChange={onChange}
          options={[
            { value: "a", label: "Option A" },
            { value: "b", label: "Option B" },
          ]}
        />
        <TextArea label="Description" error="Required" value="" onChange={onChange} />
        <FileField label="Media" hint="MP4 only" />
      </>,
    );

    const select = screen.getByLabelText("Sort") as HTMLSelectElement;
    expect(select.value).toBe("a");
    fireEvent.change(select, { target: { value: "b" } });
    expect(onChange).toHaveBeenCalled();

    const textarea = screen.getByLabelText("Description");
    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe("Required");

    expect(screen.getByLabelText("Media")).toBeDefined();
    expect(screen.getByText("MP4 only")).toBeDefined();
  });

  it("renders ProgressBar, Alert, Table, Pagination, Chip, and interactive Card", () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onCardClick = vi.fn();

    render(
      <>
        <ProgressBar value={45} label="45%" />
        <Alert tone="warn" title="Error">
          Failed
        </Alert>
        <Chip tone="success">Ready</Chip>
        <Card onClick={onCardClick}>Interactive Card</Card>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Col</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>Val</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Pagination
          page={2}
          totalPages={5}
          hasPrev={true}
          hasNext={true}
          onPrev={onPrev}
          onNext={onNext}
        />
      </>,
    );

    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("45");
    expect(screen.getByRole("alert").textContent).toContain("Failed");
    expect(screen.getByText("Ready")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Interactive Card" }));
    expect(onCardClick).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "前へ" }));
    fireEvent.click(screen.getByRole("button", { name: "次へ" }));
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("prevents Modal closing when closeDisabled is true", () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} closeDisabled title="Submitting" size="sm">
        <p>Working...</p>
      </Modal>,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    const closeBtn = screen.getByRole("button", { name: "Close" }) as HTMLButtonElement;
    expect(closeBtn.disabled).toBe(true);
  });

  it("renders Segmented, BackButton with fallbackHref, and ToastProvider", () => {
    const onSeg = vi.fn();
    render(
      <ToastProvider>
        <BackButton fallbackHref="/" label="Back" />
        <Segmented
          label="Filter"
          value="all"
          onChange={onSeg}
          options={[
            { value: "all", label: "All" },
            { value: "video", label: "Video" },
          ]}
        />
        <ToastHarness />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Video" }));
    expect(onSeg).toHaveBeenCalledWith("video");

    fireEvent.click(screen.getByRole("button", { name: "Trigger" }));
    expect(screen.getByText("Saved!")).toBeDefined();

    expect(screen.getByRole("button", { name: "Back" })).toBeDefined();
  });
});
