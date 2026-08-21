import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test83Main: RegisteredTest = {
  id: "test-83-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test83Main;
