import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test97Main: RegisteredTest = {
  id: "test-97-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test97Main;
