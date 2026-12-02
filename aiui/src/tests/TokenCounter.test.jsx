import {test,expect,describe} from "vitest";
import {render, screen} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import TokenCounter from "../components/TokenCounter";


describe("TokenCounter test", () =>{    
    test("renders correctly", () =>{
        render(<TokenCounter tokens={42} isThinking={false} />);
        const tokCountDisplay= screen.getByText(/42/);
        expect (tokCountDisplay).toBeInTheDocument();
    })
})