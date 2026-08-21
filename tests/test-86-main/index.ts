import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test86Main: RegisteredTest = {
  id: "test-86-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test86Main;
