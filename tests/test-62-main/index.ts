import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test62Main: RegisteredTest = {
  id: "test-62-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test62Main;
