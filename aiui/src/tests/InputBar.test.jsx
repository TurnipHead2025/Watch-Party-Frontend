import {test,expect,describe} from "vitest";
import {render, screen} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import InputBar from "../components/InputBar";

describe("InputBar test", () =>{
    test("Elements render correctly", () => {
        render(<InputBar inputBox="" setInputBox={() => {}} onSend={() => {}} />);
        const textBoxElement= screen.getByRole("textbox");
        expect(textBoxElement).toBeInTheDocument();

        const buttonElement= screen.getByRole("button");
        expect (buttonElement).toBeInTheDocument();
    });

   
})