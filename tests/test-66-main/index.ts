import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test66Main: RegisteredTest = {
  id: "test-66-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test66Main;
