import {test,expect,describe} from "vitest";
import {render, screen} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import MessageList from "../components/MessageList";

window.HTMLElement.prototype.scrollIntoView = () => {};

describe("Message List tests", () => {
    test("Message list Elements", () => {
    const message= [{sender:"user", text:"Whatever"}];
    render(<MessageList messages={message} />);

    const messageString = screen.getByText("Whatever");
    expect(messageString).toBeInTheDocument();
    })
})